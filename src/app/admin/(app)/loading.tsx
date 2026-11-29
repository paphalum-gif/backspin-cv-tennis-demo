import Spinner from "@/components/Spinner";

/** Shown inside the admin layout while a page fetches its data. */
export default function Loading() {
  return (
    <div className="page-loading">
      <Spinner />
    </div>
  );
}
