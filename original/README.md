<!-- Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved. -->

# The original Imogene

Harley Davis's own source files from earlier versions, unmodified (old line endings and encodings included).
Dates are those of the files.

| Folder | What it is |
|---|---|
| `1994-windows-cpp/` | Imogene 1.0 for 16-bit Windows, C++ / MFC. The code is marked 1993, the files February 1994. `CIMOBJ.CPP` is the engine. |
| `1998-win32-cpp/` | The same program ported to 32-bit Windows. |
| `1998-visual-basic/` | A rewrite started in Visual Basic: three-colour genes, nine-image grid. |
| `1999-java/` | « Version 2.0 » in Java: colour genes, pools of genes and mutations. |
| `2010-java/` | The last Java attempt: works on whole images, takes photos and standard image filters as genes. |

These are reference material and do not build as they stand. Left out because they are not Harley's alone:

- the byte-code compiler and the two headers shared with it (`IMBYTEC.CPP`, `IMBYTEC.H`, `IMGENE.H`, `IMOBJ.H`),
  by or with Nitsan Seniak;
- the colour maps, Microsoft's sample bitmap code, a Mersenne Twister, and a few Java helper classes by others;
- the image-filter libraries and competing programs that were kept alongside.
