import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="not-found">
      <span>404</span>
      <h1>Page not found</h1>
      <Link className="button button-primary" to="/dashboard">Return to requests</Link>
    </div>
  );
}
