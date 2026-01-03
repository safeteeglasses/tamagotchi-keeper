type StoryPromptProps = {
  text: string
  suggestion?: string
  result?: string
}

export default function StoryPrompt({ text, suggestion, result }: StoryPromptProps) {
  return (
    <>
      <div className="story">
        <div className="story-text">{text}</div>
        {suggestion && <div className="story-suggestion">Suggested: {suggestion}</div>}
      </div>
      {result && <div className="story-result">{result}</div>}
    </>
  )
}
