/** One grey shimmering block, shown where data will appear. */
export default function Sk({
  w = "100%",
  h = 14,
  r,
}: {
  w?: number | string;
  h?: number | string;
  r?: number | string;
}) {
  return <span className="sk" aria-hidden="true" style={{ width: w, height: h, borderRadius: r }} />;
}
