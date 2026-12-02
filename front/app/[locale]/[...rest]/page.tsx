import { notFound } from 'next/navigation';

/** Any unknown path under a locale renders the localised not-found page. */
const UnknownPage = (): never => {
  notFound();
};

export default UnknownPage;
