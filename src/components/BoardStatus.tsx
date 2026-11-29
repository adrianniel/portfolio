/** "3 here · 24 messages · Maria is writing…" */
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
        ? `${typing[0]} is writing…`
        : typing.length === 2
          ? `${typing[0]} and ${typing[1]} are writing…`
          : `${typing.length} people are writing…`

  return (
    <div className="label mt-2 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
      <span className="flex items-center gap-2">
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink opacity-40 motion-reduce:hidden" />
          <span className="relative inline-flex size-2 rounded-full bg-ink" />
        </span>
        {people <= 1 ? 'Just you here' : `${people} here now`}
      </span>
      <span aria-hidden="true">·</span>
      <span>{status === 'loading' ? 'Loading…' : `${notes} ${notes === 1 ? 'message' : 'messages'}`}</span>
      {typingText && (
        <>
          <span aria-hidden="true">·</span>
          <span className="text-ink">{typingText}</span>
        </>
      )}
    </div>
  )
}
