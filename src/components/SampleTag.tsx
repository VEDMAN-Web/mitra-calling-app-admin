/** Marks made-up data, so nobody takes it for real. */
export default function SampleTag({ text = "Sample" }: { text?: string }) {
  return <span className="pill sample">{text}</span>;
}
