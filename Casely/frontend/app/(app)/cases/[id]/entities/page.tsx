import { Suspense } from "react";
import Entities from "./Entities";

export default function Page() {
  return (
    <Suspense>
      <Entities />
    </Suspense>
  );
}
