/********
 YCX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YCX extends imogene.TerminalGenome {

    private int _gk;

    public YCX() {
        _gk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = _gk;
        result[2] = x;
    }

    public void copyFrom(Genome oldGene) {
        YCX og = (YCX)oldGene;
        _gk = og._gk;
    }

    public String toString() {
        return "#<YCX" + " " + _gk + ">";
    }
}
