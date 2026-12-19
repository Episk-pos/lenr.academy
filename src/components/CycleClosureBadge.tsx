import { useTranslation } from 'react-i18next'
import type { CycleClosureType } from '../utils/cycleClosure'

const STYLES: Record<CycleClosureType, string> = {
  partial: 'bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 ring-1 ring-gray-300 dark:ring-gray-600',
  hasFullyFedLeg: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-300 dark:ring-emerald-700',
  fullyClosed: 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-gray-900 ring-1 ring-emerald-700 dark:ring-emerald-400',
}

const LABEL_KEYS: Record<CycleClosureType, string> = {
  partial: 'cycleDiscovery.closurePartial',
  hasFullyFedLeg: 'cycleDiscovery.closureHasFullyFedLeg',
  fullyClosed: 'cycleDiscovery.closureFullyClosed',
}

const DESC_KEYS: Record<CycleClosureType, string> = {
  partial: 'cycleDiscovery.closurePartialDesc',
  hasFullyFedLeg: 'cycleDiscovery.closureHasFullyFedLegDesc',
  fullyClosed: 'cycleDiscovery.closureFullyClosedDesc',
}

/** Pill showing how internally closed a discovered cycle is. */
export default function CycleClosureBadge({ type }: { type: CycleClosureType }) {
  const { t } = useTranslation()
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${STYLES[type]}`}
      title={t(DESC_KEYS[type])}
      data-closure={type}
    >
      {t(LABEL_KEYS[type])}
    </span>
  )
}
