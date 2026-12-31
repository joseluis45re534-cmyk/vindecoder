import SearchForm from '@/components/SearchForm';
import { reportPriceLine } from '@/lib/pricing';

/**
 * The VIN field right after a page's answer, for a reader who has the car in front of them. On a phone it runs
 * from edge to edge, so that the field is as wide as in the page heads (the parent needs px-4 there).
 */
export default function VinBox({ title = 'Check the vehicle by its VIN', className = '' }: { title?: string; className?: string }) {
  return (
    <section
      aria-label="VIN check"
      className={`-mx-4 sm:mx-0 sm:rounded-2xl bg-gradient-to-br from-blue-700 to-blue-900 px-4 py-6 sm:p-7 text-center ${className}`}
    >
      <p className="text-lg font-bold text-white mb-4">{title}</p>
      <SearchForm />
      <p className="mt-4 text-sm text-blue-100">Free preview · Full report {reportPriceLine('short')}</p>
    </section>
  );
}
