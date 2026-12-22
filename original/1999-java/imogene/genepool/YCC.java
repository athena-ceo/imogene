/********
 YCC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YCC extends imogene.TerminalGenome {

    private int _gk;
    private int _bk;

    public YCC() {
        _gk = (int)(Math.random() * Population.MAXRES);
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = _gk;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        YCC og = (YCC)oldGene;
        _gk = og._gk;
        _bk = og._bk;
    }

    public String toString() {
        return "#<YCC" + " " + _gk + " " + _bk + ">";
    }
}
