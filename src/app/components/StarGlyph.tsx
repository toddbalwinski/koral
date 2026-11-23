/** One star of a rating, drawn (not a text glyph), sized to the text and coloured by `color`. */
export function StarGlyph() {
  return (
    <svg className="star-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"
        fill="currentColor"
      />
    </svg>
  )
}
