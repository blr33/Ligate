import type { SequenceDocument } from "@ligate/core";
import { VIEW_LABELS, type ViewId } from "../menus";

const COMING: Record<ViewId, string> = {
  map: "",
  sequence: "The sequence view, with translations in every reading frame, arrives with file reading in the next version.",
  enzymes: "The enzyme list, with unique cutters and supplier filters, arrives with restriction sites in the next version.",
  features: "The feature list arrives with sequence reading in the next version.",
  primers: "Primer entry, with melting temperature and binding sites, arrives in a later version.",
  history: "Each cloning step will be recorded here, so a construct carries a record of how it was made.",
};

/** The main canvas: the plasmid map or the chosen view of the active file. */
export function Canvas({ doc, view }: { doc: SequenceDocument; view: ViewId }) {
  if (view !== "map") {
    return (
      <div className="placeholder" data-view={view}>
        <h2>{VIEW_LABELS[view]}</h2>
        <p>{COMING[view]}</p>
      </div>
    );
  }
  const circular = doc.topology === "circular";
  return (
    <div className="map" data-view="map">
      <svg viewBox="0 0 400 400" className="map-svg" role="img" aria-label={`Map of ${doc.name}`}>
        {circular ? (
          <circle cx="200" cy="200" r="140" className="backbone" />
        ) : (
          <line x1="40" y1="200" x2="360" y2="200" className="backbone" />
        )}
        <text x="200" y={circular ? 195 : 170} className="map-name">
          {doc.name}
        </text>
        <text x="200" y={circular ? 218 : 230} className="map-length">
          {doc.bases.length.toLocaleString()} bp
        </text>
      </svg>
      {!doc.bases.length && <p className="muted">An empty sequence. Opening files and pasting sequences arrive in the next version.</p>}
    </div>
  );
}
