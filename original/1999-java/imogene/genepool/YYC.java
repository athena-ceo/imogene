/********
 YYC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YYC extends imogene.TerminalGenome {

    private int _bk;

    public YYC() {
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = y;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        YYC og = (YYC)oldGene;
        _bk = og._bk;
    }

    public String toString() {
        return "#<YYC" + " " + _bk + ">";
    }
}
