/********
 YYX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YYX extends imogene.TerminalGenome {


    public YYX() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = y;
        result[2] = x;
    }

    public String toString() {
        return "#<YYX" + ">";
    }
}
