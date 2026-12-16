import type { FormEvent, ReactNode } from "react";
import { Icon } from "@/app/_components/icon";
import { EmptyState } from "@/app/_components/tracks";
import type { Track } from "@/app/lib/api";

interface Props {
  query: string;
  searchInput: string;
  busy: boolean;
  results: Track[];
  setSearchInput: (value: string) => void;
  searchCatalog: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
  renderTracks: (tracks: Track[]) => ReactNode;
}

export function SearchView({
  query,
  searchInput,
  setSearchInput,
  busy,
  results,
  searchCatalog,
  onClear,
  renderTracks,
}: Props) {
  return (
    <section className="page-section">
      <div className="page-heading">
        <span className="section-kicker">FOLLOW THE FEELING</span>
        <h1>
          Find your sound<span className="heading-dot">.</span>
        </h1>
        <p>Search the catalog by song, artist or genre.</p>
      </div>
      <form
        className="large-search"
        onSubmit={(event) => void searchCatalog(event)}
      >
        <Icon name="search" size={21} />
        <input
          autoFocus
          aria-label="Search catalog"
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Try “late night drive” or an artist…"
          value={searchInput}
        />
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? "Searching…" : "Search"}
        </button>
      </form>
      {query && (
        <div className="results-caption">
          <span>
            RESULTS FOR <strong>“{query}”</strong>
          </span>
          <span>
            {results.length} {results.length === 1 ? "song" : "songs"}
          </span>
        </div>
      )}
      {results.length ? (
        renderTracks(results)
      ) : query && !busy ? (
        <EmptyState
          title="No songs found just yet."
          text="Try another artist or a shorter search."
          action="Clear search"
          onAction={onClear}
        />
      ) : !query ? (
        <div className="search-hint">
          <span className="hint-icon">
            <Icon name="sparkles" size={20} />
          </span>
          <div>
            <strong>Start with a feeling.</strong>
            <p>
              Try an artist, a song title, or a few words that describe your
              mood.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
