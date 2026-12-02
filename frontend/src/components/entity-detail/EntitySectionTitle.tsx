/** Label de seção do aside em detalhes de entidade (alinha com Tabs). */
export function EntitySectionTitle({ children }: { children: string }) {
  return (
    <div className="min-w-0 overflow-hidden border-b border-primary/10">
      <h2 className="-mb-px inline-flex min-h-11 items-center border-b-2 border-primary py-2 text-sm font-medium text-primary">
        {children}
      </h2>
    </div>
  );
}
