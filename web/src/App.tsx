import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";

const Plan = lazy(() => import("./pages/Plan"));
const TripStatus = lazy(() => import("./pages/TripStatus"));
const MyTrips = lazy(() => import("./pages/MyTrips"));
const Demo = lazy(() => import("./pages/Demo"));
const How = lazy(() => import("./pages/How"));

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-5 pt-20"><div className="skeleton h-10 w-72" /></div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="plan" element={<Plan />} />
          <Route path="trip/:id" element={<TripStatus />} />
          <Route path="trips" element={<MyTrips />} />
          <Route path="demo" element={<Demo />} />
          <Route path="how" element={<How />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
