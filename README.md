# Volymverkstan

En skolapp i matematik för åk 7–9: volym och area, enhetsbyten, skala och överslag.
Ren HTML, CSS och JavaScript utan byggsteg och utan paket. Byggd på Skolappars startmall med
stationer (`core.js` är mallens motor, oförändrad; innehållet ligger i `app.js`).

## Stationerna
Varje station börjar med en modell att utforska och fortsätter med en utmaning på 6 uppgifter
(quizet 8). Uppgifterna slumpas. Efter ett fel visas varför, efter två fel hela lösningen, och en
missad uppgift kommer tillbaka i ny form senare i omgången.

1. **Kubbygget** – bygg rätblock av centimeterkuber: volym = basyta · höjd, begränsningsarea.
2. **Enhetstrappan** – dela en liter i kubikcentimeter, flytta sedan kommat mellan m³, dm³ = liter,
   dl, cl, ml = cm³ och areaenheterna m², dm², cm², mm².
3. **Basyta × höjd** – prisma och cylinder: bygg till en given volym, räkna och välj.
4. **Kon och klot** – gissa först, häll sedan: tre koner fyller cylindern, klotet fyller två tredjedelar.
5. **Skala** – förstora en kub: längd ×k, area ×k², volym ×k³; modeller och ritningar i skala.
6. **Uppskatta** – överslag på en logaritmisk skala, och rimligt eller orimligt.
7. **Quiz** – åtta blandade frågor ur en bank på 30 (några kombinerar skala, volym och enhetsbyte), med förklaring till varje fel svar.

## Så lär sig eleven
- **Gissa först:** Kubbygget, Enhetstrappan, Basyta × höjd och Skala börjar med en fråga – sedan visar
  modellen svaret och eleven utforskar själv. Kon och klot gissar och häller i uppgifterna.
- **Löst exempel:** varje station har ett uträknat exempel steg för steg att öppna vid behov.
- **Klar:** en station är klar efter 4 rätt i rad på första försöket; det syns under uppgifterna och
  med ✓ Klar på startsidan.
- **Prata om det:** resultatet avslutas med en fråga att diskutera i klassen.

## Läroplanen (Lgr22, matematik 7–9)
- **MA.7-9.3.2** Metoder för beräkning av area, omkrets och volym hos geometriska objekt, samt enhetsbyten i samband med detta.
- **MA.7-9.3.4** Skala vid förminskning och förstoring av två- och tredimensionella objekt.
- **MA.7-9.1.6** Rimlighetsbedömning vid uppskattningar och beräkningar.

(`curriculum.json` har samma id:n.)

## Integritet
Inget konto, ingen reklam. Stjärnor och ljudval sparas bara på enheten (`localStorage`).
Skolappars kodsnutt `kotten.js` räknar anonymt hur appen används (`round_start`, `level`, `hint`,
`round_done`, `sound_off`).
