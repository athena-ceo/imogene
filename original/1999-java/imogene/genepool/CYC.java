/********
 CYC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CYC extends imogene.TerminalGenome {

    private int _rk;
    private int _bk;

    public CYC() {
        _rk = (int)(Math.random() * Population.MAXRES);
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = y;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        CYC og = (CYC)oldGene;
        _rk = og._rk;
        _bk = og._bk;
    }

    public String toString() {
        return "#<CYC" + " " + _rk + " " + _bk + ">";
    }
}
