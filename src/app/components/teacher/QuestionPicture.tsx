import { useId, useState } from 'react'
import { errorMessage } from '@/lib/errors'
import { imageUrl, uploadQuestionImage } from '@/lib/images'
import { LIMITS } from '@/lib/questionSet'

type QuestionPictureProps = {
  image: string
  imageAlt: string
  onChange: (picture: { image: string; imageAlt: string }) => void
  /** "Question 3", for the controls' names. */
  label: string
}

/** Add, describe, or remove a question's picture. Questions with a picture play in the Quiz game. */
export function QuestionPicture({ image, imageAlt, onChange, label }: QuestionPictureProps) {
  const id = useId()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File | undefined) {
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      onChange({ image: await uploadQuestionImage(file), imageAlt })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  if (!image) {
    return (
      <div className="question-picture">
        <label className="button button--ghost button--small question-picture-add" htmlFor={id}>
          {uploading ? 'Adding picture…' : '+ Add picture'}
        </label>
        <input
          id={id}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="visually-hidden"
          aria-label={`Add a picture to ${label}`}
          disabled={uploading}
          onChange={(e) => void upload(e.target.files?.[0])}
        />
        {error && <p className="field-error">{error}</p>}
      </div>
    )
  }

  return (
    <div className="question-picture question-picture--set">
      <img src={imageUrl(image)} alt={imageAlt} className="question-picture-img" />
      <div className="question-picture-side">
        <label className="field">
          <span>
            Describe the picture <small>For students who use a screen reader.</small>
          </span>
          <input
            value={imageAlt}
            onChange={(e) => onChange({ image, imageAlt: e.target.value })}
            placeholder="e.g. A triangle with three equal sides"
            maxLength={LIMITS.imageAlt}
          />
        </label>
        <button
          type="button"
          className="button button--danger button--small"
          onClick={() => onChange({ image: '', imageAlt: '' })}
        >
          Remove picture
        </button>
        <small className="muted">Questions with a picture play in the Quiz game.</small>
      </div>
    </div>
  )
}
