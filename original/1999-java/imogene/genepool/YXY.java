/********
 YXY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YXY extends imogene.TerminalGenome {


    public YXY() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = x;
        result[2] = y;
    }

    public String toString() {
        return "#<YXY" + ">";
    }
}
