import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-24">
      <p className="code text-[clamp(4rem,16vw,8rem)] leading-none text-muted">404</p>
      <h1 className="display mt-6 text-[clamp(2rem,5vw,3rem)]">This platform doesn't exist.</h1>
      <p className="mt-4 text-muted">The page you wanted isn't here. Let's get you back on a train that is.</p>
      <Link to="/" className="btn btn-primary mt-8">Back to SlackLine</Link>
    </div>
  );
}
