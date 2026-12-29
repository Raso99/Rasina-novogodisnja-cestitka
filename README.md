# Novogodišnja jelka od zvezdanih čestica

Interaktivna 3D novogodišnja jelka napravljena pomoću Three.js, WebGL2 i MediaPipe Hands. Projekat sadrži animaciju formiranja jelke, više tema boja, zimske čestitke, vatromet od čestica, muziku i zvučne efekte, galeriju fotografija i upravljanje pokretima ruke preko kamere.

## Mogućnosti

- Animirano formiranje jelke od više desetina hiljada zvezdanih čestica.
- Četiri teme: ružičasto-zlatna galaksija, ledeno-plava polarna svetlost, klasična zeleno-zlatna i ljubičasta maglina.
- Ugrađene božićne melodije i zvučni efekti vatrometa.
- Vatromet od fotografija i čestitki ispisanih česticama.
- Izmena naslova, teksta čestitke i imena pošiljaoca.
- Galerija sa do 25 fotografija, koja se čuva lokalno u pregledaču.
- Deljenje jelke i izabranih fotografija putem veze i kju-ar koda.
- Upravljanje rukom: stisnuta šaka skuplja čestice u jelku, otvoren dlan ih širi u maglinu, a spojeni prsti biraju fotografije.
- Na telefonu su dostupni vodoravni prikaz i ceo ekran.

## Pokretanje lokalno

Potreban je Node.js 22 ili noviji.

```bash
npm install
npm run dev
```

Za proveru testova i produkcijsku izgradnju:

```bash
npm test
npm run build
```

## GitHub Pages

Repozitorijum sadrži GitHub Actions radni tok koji pri svakom ažuriranju grane `main` pokreće `npm run build` i objavljuje direktorijum `dist` na GitHub Pages.

U podešavanjima repozitorijuma otvorite **Settings → Pages** i kao izvor izaberite **GitHub Actions**.

## Napomene

- Fotografije se čuvaju lokalno u pregledaču, osim ako korisnik ne napravi deljenu verziju.
- Deljenje fotografija zahteva podešen Supabase projekat i serversku funkciju iz direktorijuma `supabase/`.
- Nazivi datoteka, JavaScript identifikatori, API polja i tehnički nazivi biblioteka namerno ostaju nepromenjeni da bi program radio ispravno.
