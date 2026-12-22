/********
 CCC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CCC extends imogene.TerminalGenome {

    private int _rk;
    private int _gk;
    private int _bk;

    public CCC() {
        _rk = (int)(Math.random() * Population.MAXRES);
        _gk = (int)(Math.random() * Population.MAXRES);
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = _gk;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        CCC og = (CCC)oldGene;
        _rk = og._rk;
        _gk = og._gk;
        _bk = og._bk;
    }

    public String toString() {
        return "#<CCC" + " " + _rk + " " + _gk + " " + _bk + ">";
    }
}
