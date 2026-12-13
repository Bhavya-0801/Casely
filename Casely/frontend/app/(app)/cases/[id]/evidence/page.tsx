import { Suspense } from "react";
import Evidence from "./Evidence";

export default function Page() {
  return (
    <Suspense>
      <Evidence />
    </Suspense>
  );
}
