/********
 CXC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CXC extends imogene.TerminalGenome {

    private int _rk;
    private int _bk;

    public CXC() {
        _rk = (int)(Math.random() * Population.MAXRES);
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = x;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        CXC og = (CXC)oldGene;
        _rk = og._rk;
        _bk = og._bk;
    }

    public String toString() {
        return "#<CXC" + " " + _rk + " " + _bk + ">";
    }
}
