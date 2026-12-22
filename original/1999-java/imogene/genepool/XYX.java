/********
 XYX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XYX extends imogene.TerminalGenome {


    public XYX() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = y;
        result[2] = x;
    }

    public String toString() {
        return "#<XYX" + ">";
    }
}
