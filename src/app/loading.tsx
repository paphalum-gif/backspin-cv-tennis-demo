import Spinner from "@/components/Spinner";

/** Shown while a player page fetches its data on the server. */
export default function Loading() {
  return (
    <main className="page-loading">
      <Spinner />
    </main>
  );
}
