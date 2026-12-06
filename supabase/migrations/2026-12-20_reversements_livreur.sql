-- Lot L6 de la refonte de Flotte (HAILANDX.md §103.22, FLOTTE_SPECIFICATIONS.md §5 et §11 point 12).
-- Le livreur lit ses propres lignes du compte « courier_cash » (espèces encaissées, gardées, reversements à l'équipe),
-- pour afficher « Reversements effectués » dans l'onglet Gains. Lecture seule ; il ne voit que ses lignes.
-- Seul changement : 'courier_cash' ajouté à la liste des comptes lisibles par leur propriétaire.
drop policy if exists ledger_read on public.ledger_entries;
create policy ledger_read on public.ledger_entries for select to authenticated using (
  public.is_admin()
  or (account = 'shop' and public.fn_is_shop_owner(account_id))
  or (account in ('courier', 'courier_cash', 'buyer') and account_id = auth.uid()));
