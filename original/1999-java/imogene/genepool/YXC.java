/********
 YXC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YXC extends imogene.TerminalGenome {

    private int _bk;

    public YXC() {
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = x;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        YXC og = (YXC)oldGene;
        _bk = og._bk;
    }

    public String toString() {
        return "#<YXC" + " " + _bk + ">";
    }
}
