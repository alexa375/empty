import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export type Crumb = {
  label: string;
  to?: string;
};

type Props = {
  crumbs: Crumb[];
};

export default function Breadcrumb({ crumbs }: Props) {
  return (
    <nav className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
      {crumbs.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <span>/</span>}
          {c.to ? (
            <Link
              to={c.to}
              className="hover:text-neutral-900 dark:hover:text-neutral-100 hover:underline truncate max-w-[180px]"
            >
              {c.label}
            </Link>
          ) : (
            <span className="truncate max-w-[180px]">{c.label}</span>
          )}
        </Fragment>
      ))}
      {crumbs.length > 0 && <span>/</span>}
    </nav>
  );
}
