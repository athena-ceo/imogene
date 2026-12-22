/********
 YYY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class YYY extends imogene.TerminalGenome {


    public YYY() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = y;
        result[1] = y;
        result[2] = y;
    }

    public String toString() {
        return "#<YYY" + ">";
    }
}
