import { useCallback, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileAudio, Loader2, Upload, X } from 'lucide-react'
import { Modal } from './ui'
import { useUI } from '../context/UIContext'
import { useLibrary } from '../context/LibraryContext'
import { useToast } from '../context/ToastContext'
import { importFile, isSupportedFile, MAX_IMPORT_BYTES } from '../services/providers/local'
import { formatBytes } from '../services/format'

let rowId = 0

export default function ImportDialog() {
  const { importOpen, closeImport } = useUI()
  const { addImports } = useLibrary()
  const { notify } = useToast()
  const inputRef = useRef(null)
  const [rows, setRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [summary, setSummary] = useState(null)

  const reset = () => {
    setRows([])
    setSummary(null)
    setBusy(false)
    setDragging(false)
  }

  const close = () => {
    if (busy) return
    closeImport()
    setTimeout(reset, 150)
  }

  const addFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList || [])
      if (!incoming.length) return
      const next = []
      incoming.forEach((file) => {
        rowId += 1
        if (!isSupportedFile(file)) {
          next.push({ key: rowId, file, status: 'error', error: 'Unsupported audio format' })
          return
        }
        if (file.size > MAX_IMPORT_BYTES) {
          next.push({ key: rowId, file, status: 'error', error: 'Larger than 120 MB' })
          return
        }
        next.push({ key: rowId, file, status: 'ready', error: '' })
      })
      setRows((current) => [...current, ...next])
      setSummary(null)
    },
    []
  )

  const startImport = async () => {
    const pending = rows.filter((row) => row.status === 'ready')
    if (!pending.length || busy) return
    setBusy(true)
    let imported = 0
    let failed = 0
    let memoryOnly = 0

    for (const row of pending) {
      setRows((current) => current.map((item) => (item.key === row.key ? { ...item, status: 'working' } : item)))
      try {
        const { track, persisted } = await importFile(row.file)
        addImports([track])
        if (!persisted) memoryOnly += 1
        imported += 1
        setRows((current) =>
          current.map((item) =>
            item.key === row.key ? { ...item, status: 'done', track, error: '' } : item
          )
        )
      } catch (error) {
        failed += 1
        setRows((current) =>
          current.map((item) =>
            item.key === row.key
              ? { ...item, status: 'error', error: error.message || 'Import failed' }
              : item
          )
        )
      }
    }

    setBusy(false)
    setSummary({ imported, failed, memoryOnly })
    if (imported) {
      notify(`Imported ${imported} ${imported === 1 ? 'track' : 'tracks'}`, { tone: 'default' })
    }
    if (failed && !imported) {
      notify('No files could be imported.', { tone: 'warn' })
    }
  }

  const readyCount = rows.filter((row) => row.status === 'ready').length
  const doneCount = rows.filter((row) => row.status === 'done').length

  return (
    <Modal
      open={importOpen}
      onClose={close}
      title="Import music"
      size="md"
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={close} disabled={busy}>
            {doneCount ? 'Close' : 'Cancel'}
          </button>
          <button type="button" className="button button--primary" onClick={startImport} disabled={!readyCount || busy}>
            {busy ? <Loader2 size={15} className="spin" /> : <Upload size={15} />}
            {busy ? 'Importing…' : `Import ${readyCount || ''}`.trim()}
          </button>
        </>
      }
    >
      <div
        className={`dropzone${dragging ? ' is-dragging' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          addFiles(event.dataTransfer?.files)
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.oga,.flac,.m4a,.aac,.opus"
          multiple
          className="visually-hidden"
          onChange={(event) => {
            addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <div className="dropzone__icon">
          <FileAudio size={20} strokeWidth={1.5} />
        </div>
        <h3>Drop audio files here</h3>
        <p>MP3, WAV, OGG, M4A, FLAC where your browser supports them. Up to 120 MB per file.</p>
        <button type="button" className="button button--ghost button--sm" onClick={() => inputRef.current?.click()}>
          Choose files
        </button>
      </div>

      {rows.length ? (
        <ul className="import-list">
          {rows.map((row) => (
            <li className={`import-list__item import-list__item--${row.status}`} key={row.key}>
              <FileAudio size={16} />
              <div className="import-list__text">
                <span className="import-list__name" title={row.file.name}>{row.file.name}</span>
                <span className="import-list__meta">
                  {formatBytes(row.file.size)}
                  {row.error ? ` · ${row.error}` : null}
                  {row.status === 'done' ? ` · ${row.track?.title || 'Imported'}` : null}
                </span>
              </div>
              <span className="import-list__status">
                {row.status === 'working' ? <Loader2 size={15} className="spin" /> : null}
                {row.status === 'done' ? <CheckCircle2 size={15} /> : null}
                {row.status === 'error' ? <AlertTriangle size={15} /> : null}
                {row.status === 'ready' ? (
                  <button
                    type="button"
                    className="icon-button icon-button--subtle"
                    aria-label={`Remove ${row.file.name}`}
                    onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {summary ? (
        <p className="import-summary">
          {summary.imported} imported
          {summary.failed ? `, ${summary.failed} failed` : ''}. Imported tracks are in Your Library.
          {summary.memoryOnly
            ? ' Some files could not be stored permanently in this browser and will only last for this session.'
            : ''}
        </p>
      ) : null}

      <p className="import-note">
        Files are stored only in this browser using IndexedDB. Nothing is uploaded. Browsers may clear site data
        automatically when storage runs low, so keep your original files somewhere safe.
      </p>
    </Modal>
  )
}
