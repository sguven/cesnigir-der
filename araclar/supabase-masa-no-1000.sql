-- Oyun Odası: masa numarası 1000'e gelince 1'e döner (eskiden 30.000).
-- okey_ac zaten o an dolu olan numaraları atlıyor; en çok 200 masa açık olabildiği için hep boş numara bulunur.
-- Bir kez SQL Editor'de çalıştırılır. Tekrar çalıştırmak zararsız.
do $$
declare son bigint;
begin
  select last_value into son from ozel.okey_masa_no;
  if son > 1000 then
    alter sequence ozel.okey_masa_no maxvalue 1000 cycle restart with 1;
  else
    alter sequence ozel.okey_masa_no maxvalue 1000 cycle;
  end if;
end $$;
