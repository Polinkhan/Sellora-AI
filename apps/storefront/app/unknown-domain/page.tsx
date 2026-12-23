import { notFound } from 'next/navigation';

/** A domain that points at us but belongs to no shop. */
export default function UnknownDomainPage() {
  notFound();
}
