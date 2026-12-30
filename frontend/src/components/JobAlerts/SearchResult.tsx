import { Link } from 'react-router-dom';
import { failuresOf, summaryOf, type Report } from '../../domain/offerReport';

type Props = { title?: string; report: Report | null; error?: string };

const SearchResult = ({ title, report, error }: Props) => (
  <div role="status" className="mb-6 p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm">
    <p className="text-slate-900 dark:text-white">
      {title} : {report ? summaryOf(report) : error}{' '}
      {report && report.newOffers > 0 && <Link to="/job-offers" className="underline">Voir les offres</Link>}
    </p>
    {failuresOf(report).map(({ source, error: message }) => (
      <p key={source} className="mt-1 text-red-600 dark:text-red-400">{source} : {message}</p>
    ))}
  </div>
);

export default SearchResult;
