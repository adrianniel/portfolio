/** "3 on the board · 24 notes · Maria is writing a note…" */
export function BoardStatus({
  people,
  typing,
  notes,
  status,
}: {
  people: number
  typing: string[]
  notes: number
  status: string
}) {
  const typingText =
    typing.length === 0
      ? ''
      : typing.length === 1
        ? `${typing[0]} is writing a note…`
        : typing.length === 2
          ? `${typing[0]} and ${typing[1]} are writing notes…`
          : `${typing.length} people are writing notes…`

  return (
    <div className="label mt-10 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
      <span className="flex items-center gap-2">
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink opacity-40 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-ink" />
        </span>
        {people <= 1 ? 'Just you on the board' : `${people} on the board`}
      </span>
      <span aria-hidden="true">·</span>
      <span>{status === 'loading' ? 'Loading notes…' : `${notes} ${notes === 1 ? 'note' : 'notes'}`}</span>
      {typingText && (
        <>
          <span aria-hidden="true">·</span>
          <span className="text-ink">{typingText}</span>
        </>
      )}
    </div>
  )
}
