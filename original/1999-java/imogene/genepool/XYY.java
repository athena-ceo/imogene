/********
 XYY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XYY extends imogene.TerminalGenome {


    public XYY() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = y;
        result[2] = y;
    }

    public String toString() {
        return "#<XYY" + ">";
    }
}
