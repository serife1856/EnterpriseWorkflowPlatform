import { useEffect, useRef, useState, type ReactNode } from 'react'

declare global {
  interface Window {
    jQuery?: any
    $?: any
    ClassicEditor?: {
      create: (
        element: HTMLElement,
        config?: Record<string, any>,
      ) => Promise<any>
    }
  }
}

type CKEditorBoxProps = {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

export function CKEditorBox({
  value,
  onChange,
  placeholder = 'İş tamamlandığında hizmet değerlendirmenizi veya tamamlama raporunuzu buraya yazın...',
}: CKEditorBoxProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const editorInstanceRef = useRef<any>(null)
  const onChangeRef = useRef(onChange)
  const initialValueRef = useRef(value)
  const [fallbackMode, setFallbackMode] = useState(false)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    let mounted = true
    const element = hostRef.current
    if (!element) return

    if (!window.ClassicEditor) {
      setFallbackMode(true)
      return
    }

    window.ClassicEditor.create(element, {
      placeholder,
      toolbar: [
        'heading',
        '|',
        'bold',
        'italic',
        'link',
        'bulletedList',
        'numberedList',
        '|',
        'blockQuote',
        'insertTable',
        'undo',
        'redo',
      ],
    })
      .then((editor: any) => {
        if (!mounted) {
          editor.destroy().catch(() => {})
          return
        }
        editorInstanceRef.current = editor
        editor.setData(initialValueRef.current || '')
        editor.model.document.on('change:data', () => {
          const data = editor.getData()
          onChangeRef.current(data)
        })
      })
      .catch((err: unknown) => {
        console.error('CKEditor başlatılamadı, yedek editör açılıyor:', err)
        if (mounted) setFallbackMode(true)
      })

    return () => {
      mounted = false
      if (editorInstanceRef.current) {
        const instance = editorInstanceRef.current
        editorInstanceRef.current = null
        instance.destroy().catch(() => {})
      }
    }
  }, [placeholder])

  useEffect(() => {
    const editor = editorInstanceRef.current
    if (editor && value !== editor.getData()) {
      editor.setData(value || '')
    }
  }, [value])

  if (fallbackMode) {
    return (
      <div className="ck-fallback-wrapper">
        <div className="ck-fallback-toolbar">
          <span className="ck-badge">CKEditor</span>
          <button
            type="button"
            onClick={() => onChange(value + ' <strong>Kalın Metin</strong> ')}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            onClick={() => onChange(value + ' <em>İtalik</em> ')}
          >
            <em>I</em>
          </button>
          <button
            type="button"
            onClick={() =>
              onChange(value + '<ul><li>Madde 1</li><li>Madde 2</li></ul>')
            }
          >
            • Liste
          </button>
        </div>
        <textarea
          rows={5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      </div>
    )
  }

  return (
    <div className="ckeditor-container">
      <div ref={hostRef} />
    </div>
  )
}

type JQueryDataTableProps = {
  dataKey: string
  pageLength?: number
  children: ReactNode
}

function JQueryDataTableInner({
  pageLength = 10,
  children,
}: Omit<JQueryDataTableProps, 'dataKey'>) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = wrapperRef.current
    if (!container) return

    const tableEl = container.querySelector('table')
    const $ = window.jQuery || window.$
    if (!tableEl || !$ || typeof $.fn?.DataTable !== 'function') {
      return
    }

    const dt = $(tableEl).DataTable({
      pageLength,
      lengthMenu: [5, 10, 25, 50, 100],
      order: [],
      language: {
        search: 'Tabloda Ara (jQuery):',
        lengthMenu: 'Sayfada _MENU_ kayıt göster',
        info: '_TOTAL_ kayıttan _START_ - _END_ arası gösteriliyor',
        infoEmpty: 'Kayıt yok',
        infoFiltered: '(_MAX_ kayıt içerisinden filtrelendi)',
        zeroRecords: 'Eşleşen kayıt bulunamadı',
        paginate: {
          first: 'İlk',
          last: 'Son',
          next: 'Sonraki ›',
          previous: '‹ Önceki',
        },
      },
    })

    return () => {
      try {
        dt.destroy(false)
      } catch {
        // Ignore cleanup errors when parent container is unmounting
      }
    }
  }, [pageLength])

  return (
    <div ref={wrapperRef} className="table-scroll jquery-dt-host">
      {children}
    </div>
  )
}

export function JQueryDataTable({
  dataKey,
  pageLength = 10,
  children,
}: JQueryDataTableProps) {
  return (
    <JQueryDataTableInner key={dataKey} pageLength={pageLength}>
      {children}
    </JQueryDataTableInner>
  )
}
