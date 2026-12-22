/********
 XXX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XXX extends imogene.TerminalGenome {


    public XXX() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = x;
        result[2] = x;
    }

    public String toString() {
        return "#<XXX" + ">";
    }
}
