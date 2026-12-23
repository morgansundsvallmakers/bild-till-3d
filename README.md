# bild-till-3d
Omvandla fotografier och skannade bilder till måttriktiga 2D-konturer och enkla 3D-modeller direkt i webbläsaren

## Flera konturer

I kontursteget kan du slå på **Välj flera konturer** och markera delar i bilden eller i konturlistan. Alla valda delar behåller sina relativa lägen, sina hål och en gemensam kalibrering och tjocklek. STL, SVG och GLB exporterar hela urvalet i en fil; delarna extruderas var för sig, utan boolska operationer. I SVG-import ska de valda fyllda formerna därför inte överlappa. GLB-texturen utgår från samma originalbild för alla delar.

När tröskeln eller minsta detalj ändras beräknas konturerna på nytt och urvalet återgår till den största konturen. Bildanalysen visar som tidigare högst 30 konturer.

## Utveckling

- `npm ci` – installera beroenden
- `npm run dev` – starta utvecklingsservern
- `npm test` – kör automatiska tester
- `npm run build` – skapa produktionsbygget

Koden är uppdelad i React-komponenter (`src/components`), tillstånd och arbetsflöden (`src/hooks`), bildanalys (`src/workers`) och gemensamma funktioner för geometri, textur och export (`src/utils`). Bildanalysen körs lokalt i en web worker.
