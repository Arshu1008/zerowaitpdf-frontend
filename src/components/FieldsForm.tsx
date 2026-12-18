import type { Field } from '../tools'

export const isVisible = (f: Field, values: Record<string, string>) => !f.showIf || values[f.showIf.key] === f.showIf.value

export function defaultsFor(fields: Field[]): Record<string, string> {
  return Object.fromEntries(fields.filter((f) => f.default !== undefined).map((f) => [f.key, f.default as string]))
}

/** Typed options for the API: numbers as numbers, checkboxes as booleans, empty optional values dropped. */
export function optionsFrom(fields: Field[], values: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const f of fields) {
    if (!isVisible(f, values)) continue
    const v = values[f.key] ?? ''
    if (f.type === 'checkbox') out[f.key] = v === 'true'
    else if (v === '') continue
    else out[f.key] = f.type === 'number' ? Number(v) : v
  }
  return out
}

export function missingRequired(fields: Field[], values: Record<string, string>) {
  return fields.filter((f) => f.required && isVisible(f, values) && !(values[f.key] ?? '').trim())
}

/** Settings panel generated from a tool's field schema. */
export default function FieldsForm({ fields, values, onChange, disabled, hide = [] }: {
  fields: Field[]; values: Record<string, string>; onChange: (v: Record<string, string>) => void; disabled?: boolean; hide?: string[]
}) {
  const set = (k: string, v: string) => onChange({ ...values, [k]: v })
  const shown = fields.filter((f) => isVisible(f, values) && !hide.includes(f.key))
  if (!shown.length) return null
  return (
    <div className="options">
      <h2>Options</h2>
      <div className="grid-fields">
        {shown.map((f) => {
          const id = `f-${f.key}`
          if (f.type === 'checkbox') {
            return (
              <label key={f.key} className="field check" htmlFor={id}>
                <input id={id} type="checkbox" checked={values[f.key] === 'true'} disabled={disabled} onChange={(e) => set(f.key, e.target.checked ? 'true' : 'false')} />
                <span>{f.label}</span>
                {f.help && <small className="muted">{f.help}</small>}
              </label>
            )
          }
          return (
            <label key={f.key} className="field" htmlFor={id}>
              <span>{f.label}{f.required && ' *'}</span>
              {f.type === 'select' ? (
                <select id={id} value={values[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} disabled={disabled}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea id={id} rows={4} value={values[f.key] ?? ''} placeholder={f.placeholder} disabled={disabled} onChange={(e) => set(f.key, e.target.value)} />
              ) : (
                <input id={id} type={f.type} value={values[f.key] ?? ''} placeholder={f.placeholder} disabled={disabled} min={f.min} max={f.max}
                  step={f.type === 'number' ? 'any' : undefined} autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                  onChange={(e) => set(f.key, e.target.value)} />
              )}
              {f.help && <small className="muted">{f.help}</small>}
            </label>
          )
        })}
      </div>
    </div>
  )
}
