# bild-till-3d
Omvandla fotografier och skannade bilder till måttriktiga 2D-konturer och enkla 3D-modeller direkt i webbläsaren

## Utveckling

- `npm ci` – installera beroenden
- `npm run dev` – starta utvecklingsservern
- `npm test` – kör automatiska tester
- `npm run build` – skapa produktionsbygget

Koden är uppdelad i React-komponenter (`src/components`), tillstånd och arbetsflöden (`src/hooks`), bildanalys (`src/workers`) och gemensamma funktioner för geometri, textur och export (`src/utils`). Bildanalysen körs lokalt i en web worker.
