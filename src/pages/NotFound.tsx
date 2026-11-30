import { Link } from "react-router-dom";
import "./NotFound.css";

const NotFound = () => (
  <main className="notfound">
    <p className="notfound-code">404</p>
    <h1>This page wandered off.</h1>
    <p>The link may be old or mistyped.</p>
    <Link to="/" className="notfound-link">
      Back to the homepage
    </Link>
  </main>
);

export default NotFound;
