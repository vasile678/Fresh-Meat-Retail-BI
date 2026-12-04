export function classifyPromoOutcome(code: number | null, result: any, active: any) {
  const target = result?.target_release;
  const matches = active?.release_status === 'RELEASE_PASS' && target &&
    active.week === target.week && active.year === target.year;
  if (code === 0 && matches && result.result_code === 'RELEASE_PUBLISHED') {
    return { status: 'PUBLISHED' as const, release_status: 'RELEASE_PASS' as const,
      message: 'Datele colectate au fost validate și publicate.', success: true };
  }
  if (code === 0 && matches && result.result_code === 'ALREADY_CURRENT') {
    return { status: 'COMPLETED' as const, release_status: 'RELEASE_PASS' as const,
      message: 'Raportul validat este deja la zi; nu a fost publicat un raport nou.', success: true };
  }
  if (result?.result_code === 'BLOCKED_FAIL_CLOSED') {
    return { status: 'RELEASE_BLOCKED' as const, release_status: 'FAIL_CLOSED' as const,
      message: 'Datele noi nu au trecut validarea. Raportul anterior a fost pastrat.', success: false };
  }
  return { status: 'FAILED' as const, release_status: 'FAIL_CLOSED' as const,
    message: 'Executia nu a confirmat publicarea unui raport validat pentru saptamana tinta.', success: false };
}
