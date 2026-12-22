/********
 CYY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CYY extends imogene.TerminalGenome {

    private int _rk;

    public CYY() {
        _rk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = y;
        result[2] = y;
    }

    public void copyFrom(Genome oldGene) {
        CYY og = (CYY)oldGene;
        _rk = og._rk;
    }

    public String toString() {
        return "#<CYY" + " " + _rk + ">";
    }
}
