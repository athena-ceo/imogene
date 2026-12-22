/********
 XCX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XCX extends imogene.TerminalGenome {

    private int _gk;

    public XCX() {
        _gk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = _gk;
        result[2] = x;
    }

    public void copyFrom(Genome oldGene) {
        XCX og = (XCX)oldGene;
        _gk = og._gk;
    }

    public String toString() {
        return "#<XCX" + " " + _gk + ">";
    }
}
