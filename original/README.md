<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# The original Imogene

Imogene is Harley Davis's own project. These are its source files, from earlier versions, unmodified (old line endings and encodings included).
Dates are those of the files.

| Folder | What it is |
|---|---|
| `1994-windows-cpp/` | Imogene 1.0 for 16-bit Windows, C++ / MFC. The code is marked 1993, the files February 1994. `CIMOBJ.CPP` is the engine. |
| `1998-win32-cpp/` | The same program ported to 32-bit Windows. |
| `1998-visual-basic/` | A rewrite started in Visual Basic: three-colour genes, nine-image grid. |
| `1999-java/` | « Version 2.0 » in Java: colour genes, pools of genes and mutations. |
| `2010-java/` | The last Java attempt: works on whole images, takes photos and standard image filters as genes. |

Who wrote the byte-code compiler and machine (`IMBYTEC.CPP`, `IMBYTEC.H`) is being confirmed: their copyright lines name
Nitsan Seniak, with whom Harley talked about the project. The genes (`IMGENE.H`, and `ImGeneLit.h` in 1998) and the core
structures (`IMOBJ.H`) are Harley's (Harley, 2026-12-23), though their old copyright lines name Nitsan too, for byte code.
Nitsan agrees to the use of anything from that period, as reported by Harley (2026-12-22).

These are reference material and do not build as they stand. Left out because they are other people's work:

- the colour maps, Microsoft's sample bitmap code, a Mersenne Twister, and a few Java helper classes by others;
- the image-filter libraries and competing programs that were kept alongside.
