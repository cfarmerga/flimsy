import { Suspense } from "react";
import { HomeContent } from "./home-content";

const Home = () => (
  <main className="home">
    <h1>Flimsy</h1>
    <Suspense>
      <HomeContent />
    </Suspense>
  </main>
);

export default Home;
