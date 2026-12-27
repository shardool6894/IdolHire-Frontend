// The idolHire mark: "iH", with the dot of the i as a block of its own colour, one person picked out.
export default function Logo({ className = "text-xl" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display ${className}`}>
      <svg viewBox="36 36 188 184" className="h-[0.9em] w-auto" aria-hidden="true">
        <path fill="currentColor" d="M36 108h44v112H36zM104 36h44v70h32V36h44v184h-44v-70h-32v70h-44z" />
        <path className="fill-red" d="M36 36h44v44H36z" />
      </svg>
      idolHire
    </span>
  );
}
