/********
 XYC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XYC extends imogene.TerminalGenome {

    private int _bk;

    public XYC() {
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = y;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        XYC og = (XYC)oldGene;
        _bk = og._bk;
    }

    public String toString() {
        return "#<XYC" + " " + _bk + ">";
    }
}
