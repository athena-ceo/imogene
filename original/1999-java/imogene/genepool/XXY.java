/********
 XXY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XXY extends imogene.TerminalGenome {


    public XXY() {
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = x;
        result[2] = y;
    }

    public String toString() {
        return "#<XXY" + ">";
    }
}
